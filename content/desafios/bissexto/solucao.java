import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int ano = sc.nextInt();
        boolean bissexto = (ano % 4 == 0 && ano % 100 != 0) || ano % 400 == 0;
        if (bissexto) {
            System.out.println(ano + " é bissexto");
        } else {
            System.out.println(ano + " não é bissexto");
        }
    }
}
