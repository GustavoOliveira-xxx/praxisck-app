import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int ano = sc.nextInt();
        // (múltiplo de 4 E não de 100) OU múltiplo de 400
        boolean bissexto = (ano % 4 == 0 && ano % 100 != 0) || ano % 400 == 0;
        System.out.println("Bissexto: " + bissexto);
    }
}
