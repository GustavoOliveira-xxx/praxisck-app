import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int dia = sc.nextInt();
        switch (dia) {
            case 1:
                System.out.println("Domingo");
            case 2:
                System.out.println("Segunda-feira");
        }
    }
}
